import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');

const CODE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs']);

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (CODE_EXTENSIONS.has(path.extname(entry.name))) {
      results.push(full);
    }
  }
  return results;
}

const failures = [];
const warnings = [];

function fail(check, detail) {
  failures.push(`[FAIL] ${check}: ${detail}`);
}

function warn(check, detail) {
  warnings.push(`[WARN] ${check}: ${detail}`);
}

// 1. Scan src/ for unsafe DOM/JS execution, secret leaks, SQL interpolation, banned NEXT_PUBLIC_ flags
const srcFiles = walkFiles(SRC_DIR);

const FORBIDDEN_PATTERNS = [
  { name: 'eval()', regex: /\beval\s*\(/ },
  { name: 'new Function()', regex: /\bnew\s+Function\s*\(/ },
  { name: 'innerHTML', regex: /\.innerHTML\b/ },
  { name: 'document.write()', regex: /\bdocument\.write\s*\(/ },
  {
    name: 'Hardcoded private key / live token',
    regex: /(-----BEGIN [A-Z ]*PRIVATE KEY-----|sk_live_[0-9a-zA-Z]{16,}|rzp_live_[0-9a-zA-Z]{10,}|AKIA[0-9A-Z]{16})/,
  },
  {
    name: 'Sensitive variable in NEXT_PUBLIC_*',
    regex: /\bNEXT_PUBLIC_(ADMIN_EMAILS|SUPABASE_SERVICE|SERVICE_ROLE|SESSION_SECRET|JWT_SECRET|RAZORPAY_SECRET|RAZORPAY_WEBHOOK|RESEND_API|SMTP_PASS)\w*\b/,
  },
];

for (const filePath of srcFiles) {
  const rel = path.relative(ROOT, filePath).replace(/\\/g, '/');
  const content = fs.readFileSync(filePath, 'utf8');

  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.regex.test(content)) {
      fail(rule.name, rel);
    }
  }

  // Only allow dangerouslySetInnerHTML for safeJsonLdStringify(...) JSON-LD scripts
  if (/dangerouslySetInnerHTML/.test(content)) {
    const allowedFiles = new Set([
      'src/app/layout.tsx',
      'src/app/product/[slug]/page.tsx',
    ]);
    const allowed = allowedFiles.has(rel) && /safeJsonLdStringify\(/.test(content);
    if (!allowed) {
      fail('Unapproved dangerouslySetInnerHTML usage', rel);
    }
  }

  // Flag raw SQL template literal interpolation
  if (/`[^`]*\b(SELECT|INSERT|UPDATE|DELETE|DROP)\b[^`]*\$\{[^`]*`/.test(content)) {
    fail('Potential SQL string interpolation', rel);
  }
}

// 2. Every /api/admin/*/route.ts must enforce verifyAdminRequest
const adminApiDir = path.join(SRC_DIR, 'app', 'api', 'admin');
const adminRoutes = walkFiles(adminApiDir).filter((f) => /route\.(ts|js)$/.test(f));
if (adminRoutes.length === 0) {
  fail('Admin API discovery', 'No /api/admin route handlers found.');
}
for (const routeFile of adminRoutes) {
  const rel = path.relative(ROOT, routeFile).replace(/\\/g, '/');
  const content = fs.readFileSync(routeFile, 'utf8');
  if (!/verifyAdminRequest\s*\(/.test(content)) {
    fail('Missing verifyAdminRequest() in admin route', rel);
  }
}

// 3. Server SSR guard + proxy guard must exist
const proxyFile = path.join(SRC_DIR, 'proxy.ts');
if (!fs.existsSync(proxyFile)) {
  fail('Edge/App proxy guard missing', 'Expected src/proxy.ts');
} else {
  const proxyContent = fs.readFileSync(proxyFile, 'utf8');
  if (!/verifySessionToken/.test(proxyContent) || !/\/admin/.test(proxyContent)) {
    fail('Incomplete proxy guard', 'src/proxy.ts must verify session token for /admin routes');
  }
}

const adminPageFile = path.join(SRC_DIR, 'app', 'admin', 'page.tsx');
if (!fs.existsSync(adminPageFile) || !/requireAdminSession/.test(fs.readFileSync(adminPageFile, 'utf8'))) {
  fail('Missing SSR requireAdminSession guard', 'src/app/admin/page.tsx');
}

// 4. Authoritative server pricing + webhook timingSafeEqual check
const ordersRoute = path.join(SRC_DIR, 'app', 'api', 'orders', 'route.ts');
if (fs.existsSync(ordersRoute)) {
  const ordersContent = fs.readFileSync(ordersRoute, 'utf8');
  if (!/computeAuthoritativeOrder/.test(ordersContent) || !/verifySameOrigin/.test(ordersContent)) {
    fail('Orders route missing server pricing or CSRF check', 'src/app/api/orders/route.ts');
  }
}

const razorpayLib = path.join(SRC_DIR, 'lib', 'payments', 'razorpay.ts');
if (!fs.existsSync(razorpayLib) || !/timingSafeEqual/.test(fs.readFileSync(razorpayLib, 'utf8'))) {
  fail('Razorpay verification missing timingSafeEqual', 'src/lib/payments/razorpay.ts');
}

// 5. Security headers & poweredByHeader in next.config.mjs
const nextConfigPath = path.join(ROOT, 'next.config.mjs');
if (!fs.existsSync(nextConfigPath)) {
  fail('Missing next.config.mjs', 'next.config.mjs not found');
} else {
  const nextConfigContent = fs.readFileSync(nextConfigPath, 'utf8');
  for (const requiredToken of [
    'poweredByHeader: false',
    'Content-Security-Policy',
    'Strict-Transport-Security',
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
    'Permissions-Policy',
  ]) {
    if (!nextConfigContent.includes(requiredToken)) {
      fail('Missing HTTP security header configuration', `${requiredToken} missing in next.config.mjs`);
    }
  }
}

// 6. .gitignore env protection check
const gitignorePath = path.join(ROOT, '.gitignore');
if (fs.existsSync(gitignorePath)) {
  const gitignore = fs.readFileSync(gitignorePath, 'utf8');
  if (!/\.env/.test(gitignore)) {
    fail('.gitignore check', '.env patterns are not ignored in .gitignore');
  }
} else {
  warn('.gitignore check', '.gitignore file missing');
}

// 7. Warn (non-blocking local dev) if .env.local still defines deprecated NEXT_PUBLIC_ADMIN_EMAILS or lacks SESSION_SECRET
const envLocalPath = path.join(ROOT, '.env.local');
if (fs.existsSync(envLocalPath)) {
  const envLocal = fs.readFileSync(envLocalPath, 'utf8');
  if (/^\s*NEXT_PUBLIC_ADMIN_EMAILS\s*=/m.test(envLocal)) {
    warn(
      'Env cleanup recommended',
      'Rename NEXT_PUBLIC_ADMIN_EMAILS -> ADMIN_EMAILS in .env.local (code no longer reads NEXT_PUBLIC_ADMIN_EMAILS).'
    );
  }
  const sessionSecretMatch = envLocal.match(/^\s*SESSION_SECRET\s*=\s*(.*)$/m);
  const sessionSecretVal = sessionSecretMatch?.[1]?.trim() ?? '';
  if (sessionSecretVal.length < 32) {
    warn(
      'SESSION_SECRET missing or short in .env.local',
      'Set SESSION_SECRET (>= 32 chars) in .env.local and production env vars so /api/auth/session works under NODE_ENV=production.'
    );
  }
}

console.log(`Scanned ${srcFiles.length} source files and ${adminRoutes.length} admin API routes.`);
for (const w of warnings) {
  console.warn(w);
}
if (failures.length > 0) {
  for (const f of failures) {
    console.error(f);
  }
  console.error(`\nSecurity check FAILED with ${failures.length} issue(s).`);
  process.exit(1);
}

console.log('All security gate checks PASSED.');
