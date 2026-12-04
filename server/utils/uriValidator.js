import dns from 'node:dns/promises';
import net from 'node:net';

const INVALID_DB_CHARS = /[/\\."$*<>:|?]/;

/**
 * Checks if an IPv4 or IPv6 address is in a blocked metadata/link-local range
 * or (when local DBs are disallowed) a private/loopback range.
 */
export function isBlockedIp(ip, allowLocal) {
  if (!ip) return true;

  // Normalize IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1)
  const normalized = ip.startsWith('::ffff:') ? ip.slice(7) : ip;

  // Always block unspecified & cloud metadata / link-local addresses
  if (
    normalized === '0.0.0.0' ||
    normalized === '::' ||
    normalized.startsWith('169.254.') ||
    normalized.toLowerCase().startsWith('fe80:')
  ) {
    return true;
  }

  if (allowLocal) {
    return false;
  }

  // Block loopback & RFC1918 private ranges when ALLOW_LOCAL_MONGODB is not enabled
  if (normalized === '::1' || normalized.startsWith('127.')) return true;
  if (normalized.startsWith('10.')) return true;
  if (normalized.startsWith('192.168.')) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(normalized)) return true;
  if (normalized.toLowerCase().startsWith('fc') || normalized.toLowerCase().startsWith('fd')) {
    return true;
  }

  return false;
}

/**
 * Resolves a single hostname via DNS, ensures none of its IPs are blocked,
 * and records the validated IP records in `validatedMap` for DNS pinning.
 */
async function validateHostnameDestination(hostname, allowLocal, validatedMap) {
  const lowerHost = hostname.toLowerCase();
  if (!allowLocal && lowerHost === 'localhost') {
    const err = new Error('Connections to localhost are disabled in this environment.');
    err.statusCode = 403;
    err.code = 'FORBIDDEN_HOST';
    throw err;
  }

  const ipFamily = net.isIP(hostname);
  if (ipFamily) {
    if (isBlockedIp(hostname, allowLocal)) {
      const err = new Error('Connection to this IP address is restricted for security reasons.');
      err.statusCode = 403;
      err.code = 'FORBIDDEN_HOST';
      throw err;
    }
    validatedMap.set(lowerHost, [{ address: hostname, family: ipFamily }]);
    return;
  }

  try {
    const resolved = await dns.lookup(hostname, { all: true });
    if (!Array.isArray(resolved) || resolved.length === 0) {
      const err = new Error(`Unable to resolve host "${hostname}".`);
      err.statusCode = 400;
      err.code = 'DNS_RESOLUTION_FAILED';
      throw err;
    }
    for (const record of resolved) {
      if (isBlockedIp(record.address, allowLocal)) {
        const err = new Error('Connection destination resolves to a restricted network address.');
        err.statusCode = 403;
        err.code = 'FORBIDDEN_HOST';
        throw err;
      }
    }
    validatedMap.set(lowerHost, resolved);
  } catch (dnsErr) {
    if (dnsErr.statusCode) throw dnsErr;
    const err = new Error(`DNS resolution failed for host "${hostname}".`);
    err.statusCode = 400;
    err.code = 'DNS_RESOLUTION_FAILED';
    throw err;
  }
}

/**
 * Resolves `_mongodb._tcp.<hostname>` SRV records for mongodb+srv:// URIs
 * and validates every resolved target host's IP addresses against SSRF rules.
 */
async function validateSrvDestinations(hostname, allowLocal, validatedMap) {
  if (!allowLocal && hostname.toLowerCase() === 'localhost') {
    const err = new Error('Connections to localhost are disabled in this environment.');
    err.statusCode = 403;
    err.code = 'FORBIDDEN_HOST';
    throw err;
  }

  let srvRecords;
  try {
    srvRecords = await dns.resolveSrv(`_mongodb._tcp.${hostname}`);
  } catch {
    const err = new Error('Unable to resolve SRV records for the specified MongoDB host.');
    err.statusCode = 400;
    err.code = 'SRV_RESOLUTION_FAILED';
    throw err;
  }

  if (!Array.isArray(srvRecords) || srvRecords.length === 0) {
    const err = new Error('No SRV records found for the specified MongoDB host.');
    err.statusCode = 400;
    err.code = 'SRV_RESOLUTION_FAILED';
    throw err;
  }

  for (const record of srvRecords) {
    if (!record?.name) continue;
    await validateHostnameDestination(record.name, allowLocal, validatedMap);
  }
}

/**
 * Creates a Node `net.connect` / `tls.connect` compatible `lookup` function
 * that pins hostnames to the validated IP addresses from `validatedMap`,
 * and validates any newly discovered replica-set hosts before allowing connection.
 */
function createPinnedLookup(validatedMap, allowLocal) {
  return function pinnedLookup(hostname, options, callback) {
    let opts = options;
    let cb = callback;
    if (typeof opts === 'function') {
      cb = opts;
      opts = {};
    } else if (typeof opts === 'number') {
      opts = { family: opts };
    } else if (!opts) {
      opts = {};
    }

    const lowerHost = (hostname || '').toLowerCase();

    const finish = (records) => {
      const filtered = opts.family
        ? records.filter((r) => r.family === opts.family)
        : records;
      const chosen = filtered.length > 0 ? filtered : records;

      if (opts.all) {
        return cb(null, chosen);
      }
      return cb(null, chosen[0].address, chosen[0].family);
    };

    if (validatedMap.has(lowerHost)) {
      return finish(validatedMap.get(lowerHost));
    }

    // Fallback for replica-set member hosts discovered post-connect: validate & pin
    validateHostnameDestination(hostname, allowLocal, validatedMap)
      .then(() => finish(validatedMap.get(lowerHost)))
      .catch((err) => cb(err));
  };
}

/**
 * Validates a MongoDB connection URI and database name.
 * Enforces scheme checks and SSRF/destination restrictions for both mongodb:// and mongodb+srv://.
 */
export async function validateConnectionInput(uri, databaseName) {
  if (!uri || typeof uri !== 'string' || !uri.trim()) {
    const err = new Error('MongoDB connection URI is required.');
    err.statusCode = 400;
    err.code = 'INVALID_URI';
    throw err;
  }

  const trimmedUri = uri.trim();
  const isSrv = /^mongodb\+srv:\/\//i.test(trimmedUri);
  if (!isSrv && !/^mongodb:\/\//i.test(trimmedUri)) {
    const err = new Error('Connection URI must start with mongodb:// or mongodb+srv://');
    err.statusCode = 400;
    err.code = 'INVALID_URI_SCHEME';
    throw err;
  }

  if (!databaseName || typeof databaseName !== 'string' || !databaseName.trim()) {
    const err = new Error('Database name is required.');
    err.statusCode = 400;
    err.code = 'INVALID_DATABASE_NAME';
    throw err;
  }

  const trimmedDb = databaseName.trim();
  if (trimmedDb.length > 64 || INVALID_DB_CHARS.test(trimmedDb)) {
    const err = new Error('Database name contains invalid characters or exceeds 64 characters.');
    err.statusCode = 400;
    err.code = 'INVALID_DATABASE_NAME';
    throw err;
  }

  // Extract host section between :// (after optional user:pass@) and / or ?
  const withoutScheme = trimmedUri.replace(/^mongodb(\+srv)?:\/\//i, '');
  const authorityPart = withoutScheme.split('/')[0].split('?')[0];
  const hostListPart = authorityPart.includes('@')
    ? authorityPart.slice(authorityPart.lastIndexOf('@') + 1)
    : authorityPart;

  if (!hostListPart) {
    const err = new Error('Connection URI is missing a valid host.');
    err.statusCode = 400;
    err.code = 'INVALID_URI_HOST';
    throw err;
  }

  const allowLocal = process.env.ALLOW_LOCAL_MONGODB === 'true';
  const validatedMap = new Map();
  const hosts = hostListPart.split(',').map((h) => h.trim()).filter(Boolean);

  if (isSrv) {
    if (hosts.length !== 1 || hosts[0].includes(':')) {
      const err = new Error('mongodb+srv:// URIs must specify a single hostname without a port.');
      err.statusCode = 400;
      err.code = 'INVALID_SRV_URI';
      throw err;
    }
    await validateSrvDestinations(hosts[0], allowLocal, validatedMap);
  } else {
    for (const hostEntry of hosts) {
      const hostname = hostEntry.startsWith('[')
        ? hostEntry.slice(1, hostEntry.indexOf(']'))
        : hostEntry.split(':')[0];

      if (!hostname) {
        const err = new Error('Connection URI contains an empty host.');
        err.statusCode = 400;
        err.code = 'INVALID_URI_HOST';
        throw err;
      }

      await validateHostnameDestination(hostname, allowLocal, validatedMap);
    }
  }

  const lookup = createPinnedLookup(validatedMap, allowLocal);
  return { uri: trimmedUri, databaseName: trimmedDb, lookup };
}
