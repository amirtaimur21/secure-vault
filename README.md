# SecureVault Micro-Finance

A security-focused internal micro-finance web platform built for **CSC232 — Information Security (Fall-2026)** at COMSATS University Islamabad. SecureVault manages customer onboarding, encrypted PII storage, and digitally signed loan approvals across a hardened 3-machine local office network.

---

## Team Members & Responsibilities

| Member | Focus Area | Key Deliverables |
| :--- | :--- | :--- |
| **Amir Taimur** | Web Development & Application Security | Full-stack Next.js application, PostgreSQL/Prisma schema, Argon2id auth, TOTP MFA, AES-256-GCM field encryption, Ed25519 signatures, hash-chained audit logs, RBAC enforcement, Docker Compose packaging |
| **Zeeshan & Hadeed** | Network Hardening, Attacks & Reporting | 3-VM VirtualBox LAN setup, Nginx TLS 1.3 reverse proxy, UFW firewall, `arpwatch`/`fail2ban` setup, MITM/ARP spoofing & Nmap testing, consented phishing simulation, Design Note, Threat Table & Presentation |

---

## System Overview & Stack

SecureVault is designed for a seed-stage micro-finance team serving ~500 customers across four internal stakeholder roles (`CUSTOMER`, `LOAN_OFFICER`, `AUDITOR`, `IT_OPS`).

- **Frontend & API:** Next.js (App Router, TypeScript strict mode), Tailwind CSS, Zod validation
- **Database:** PostgreSQL 17 with Prisma ORM (`@prisma/adapter-pg`)
- **Cryptography:**
  - `argon2` — Argon2id password hashing
  - `node:crypto` — AES-256-GCM field encryption, Ed25519 digital signatures, SHA-256 audit log chaining, HMAC-SHA256 session cookies
  - `otplib` + `qrcode` — RFC 6238 TOTP multi-factor authentication
- **Containerization:** Docker & Docker Compose (`127.0.0.1:3000` for the web app, `127.0.0.1:5555` for Prisma Studio, internal bridge network for PostgreSQL)

---

## Getting Started

### 1. Environment & Key Generation

Copy the example environment file and generate fresh cryptographic keys (`AES_MASTER_KEY`, `SESSION_HMAC_SECRET`, `ED25519_PRIVATE_KEY`, `ED25519_PUBLIC_KEY`):

```bash
cp .env.example .env
npx tsx scripts/generate-keys.ts
```

Restrict `.env` permissions on Linux servers before deployment:

```bash
chmod 600 .env
```

### 2. Run with Docker Compose

```bash
docker compose up -d --build
```

The application binds strictly to `127.0.0.1:3000` so external LAN traffic must pass through the Nginx TLS reverse proxy.

### 3. Verification Scripts

```bash
# Verify keygen -> AES-256-GCM encrypt/decrypt -> Ed25519 sign/verify flow
npx tsx scripts/verify-crypto-demo.ts

# Run end-to-end adverse-condition & tamper-detection tests
npx tsx scripts/test-adverse-conditions.ts
```

---

## Codebase Layout

```text
secure-vault/
├── app/
│   ├── (auth)/login/page.tsx         # Login screen
│   ├── (auth)/mfa/page.tsx           # TOTP MFA enrollment & verification
│   ├── customer/page.tsx             # Customer self-service portal
│   ├── officer/page.tsx              # Loan officer review & decision portal
│   ├── auditor/page.tsx              # Read-only compliance & signature verification
│   ├── admin/page.tsx                # IT Ops lockouts, security events & tamper recovery
│   ├── unauthorized/page.tsx         # 403 access restricted page
│   └── api/                          # REST API route handlers
├── components/                       # Shared UI shell, badges, modals & error components
├── lib/
│   ├── audit.ts                      # Append-only hash-chained audit logger
│   ├── crypto.ts                     # AES-256-GCM field encryption (v1:<iv>:<tag>:<ct>)
│   ├── integrity.ts                  # Ed25519 decision signing & audit chain verification
│   ├── mfa.ts                        # TOTP secret generation & 6-digit validation
│   ├── password.ts                   # Argon2id hashing & verification
│   ├── prisma.ts                     # PostgreSQL 17 Prisma adapter singleton
│   ├── rbac.ts                       # Role guards & permission checks
│   ├── session.ts                    # Opaque tokens + HMAC-SHA256 cookie signing
│   ├── tamper-recovery.ts            # Zero-PII IT Ops snapshot verification & restore
│   └── validation.ts                 # Shared Zod schemas
├── prisma/
│   ├── schema.prisma                 # Database models
│   ├── migrations/                   # SQL migrations
│   └── seed.ts                       # Demo accounts (Customers, Officer, Auditor, IT Ops)
├── scripts/                          # Keygen, crypto demo, Studio proxy & adverse tests
├── proxy.ts                          # Security headers & unauthenticated pre-check
├── Dockerfile
└── docker-compose.yml
```

---

## Security Architecture

### Cryptographic Controls

| Control | Mechanism | Purpose |
| :--- | :--- | :--- |
| **Passwords** | Argon2id (`19456+ KiB`, `t=3`, `p=1`, 16B salt) | Memory-hard hashing resistant to GPU cracking and timing attacks |
| **Staff MFA** | TOTP (RFC 6238, 6-digit, 30s window) | Stops credential-only takeovers; seed stored AES-256-GCM encrypted |
| **PII at Rest** | AES-256-GCM (96-bit random IV, 128-bit tag) | Protects CNIC, income, bank account, and repayment history in PostgreSQL |
| **Transport** | TLS 1.3 / 1.2 via Nginx reverse proxy | Prevents LAN sniffing and credential interception |
| **Loan & Log Integrity** | Ed25519 signatures + SHA-256 hash chain | Detects direct database tampering; private key stays outside PostgreSQL |
| **Sessions** | 32-byte CSPRNG token + HMAC-SHA256 cookie | `HttpOnly; Secure; SameSite=Strict`; modified cookies trigger `TAMPER_ALERT` |

### Access Control (RBAC + Ownership)

| Capability | `CUSTOMER` | `LOAN_OFFICER` | `AUDITOR` | `IT_OPS` |
| :--- | :---: | :---: | :---: | :---: |
| Own profile & loan applications | Yes | No | No | No |
| View decrypted customer PII | Own only | Yes (logged) | Masked (`cnicLast4`); unmask requires logged reason | No |
| Approve / reject loans | No | Yes (Ed25519 signed) | No | No |
| Audit logs & chain verification | No | No | Yes (read-only) | Security events only (no PII) |
| Loan tamper snapshot restore | No | No | No | Yes (logged `TAMPER_RESOLVED`) |
| Account unlock & health checks | No | No | No | Yes |

---

## Data Model & API Reference

### Core Prisma Models

- **`User`**: UUID, unique email, `fullName`, Argon2id `passwordHash`, `role`, `mfaEnabled`, encrypted TOTP secrets (`mfaSecretEnc`, `mfaPendingSecretEnc`), `failedLoginCount`, `lockedUntil`.
- **`Session`**: Opaque `tokenHash` (SHA-256), `ipAddress`, `userAgent`, `mfaVerified`, `expiresAt` (8h staff / 1h customer), `revokedAt`.
- **`CustomerProfile`**: AES-256-GCM encrypted `cnicCiphertext`, `monthlyIncomeCiphertext`, `bankAccountCiphertext`, `repaymentHistoryCiphertext`, plus masked `cnicLast4`.
- **`LoanApplication`**: `requestedAmount`, `termMonths`, `purpose`, `status` (`PENDING` / `APPROVED` / `REJECTED`), `decisionNotes`, `decisionPayloadHash` (SHA-256), `decisionSignature` (Ed25519).
- **`AuditLog`**: Sequential `id`, `actorId`, `actorRole`, `action`, `targetType`, `targetId`, `metadataJson`, `prevLogHash`, `currentLogHash`, `signature` (Ed25519).

### REST Endpoints

- **Auth & Sessions:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/mfa/setup`, `POST /api/auth/mfa/verify`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/tampered`
- **Customer Records:** `GET /api/customers`, `GET /api/customers/[id]`, `PATCH /api/customers/[id]`, `POST /api/customers/[id]/unmask`
- **Loans & Integrity:** `GET /api/loans`, `POST /api/loans`, `POST /api/loans/[id]/decision`, `GET /api/loans/[id]/verify`
- **Audit Trail:** `GET /api/audit-logs`, `GET /api/audit-logs/verify-chain`
- **IT Operations:** `GET /api/admin/health`, `GET /api/admin/security-events`, `POST /api/admin/loans/[id]/restore`, `POST /api/admin/users/[id]/unlock`

---

## Network Lab, Hardening & Attack Testing (Zeeshan & Hadeed)

### VirtualBox 3-Machine Lab (`securevault-lan`)

| Machine | OS | Static IP | Role |
| :--- | :--- | :--- | :--- |
| **VM 1 — Server** | Ubuntu Server 24.04 LTS | `192.168.56.10` | Runs SecureVault Docker stack, Nginx TLS proxy, UFW, `arpwatch`, `fail2ban` |
| **VM 2 — Workstation** | Ubuntu Desktop / Windows | `192.168.56.20` | Legitimate Loan Officer / Customer browser client |
| **VM 3 — Attacker** | Kali Linux | `192.168.56.30` | Runs Ettercap/Bettercap, Wireshark, Nmap, Burp Suite, and Gophish |

### Server Hardening Summary (VM 1)

1. **Nginx TLS 1.3/1.2 Proxy:** Terminates HTTPS on `443`, redirects HTTP `80 -> 443`, sets HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and forwards to `127.0.0.1:3000`.
2. **UFW Default-Deny Firewall:** Blocks direct LAN access to `3000` and `5432`; permits `80/tcp`, `443/tcp`, and `22/tcp` strictly from `192.168.56.20`.
3. **SSH & Host Defences:** `PermitRootLogin no`, `MaxAuthTries 3`, `fail2ban` enabled, and `arpwatch` monitoring the LAN interface for MAC/IP spoofing.

### Security & Adverse-Condition Tests

1. **ARP Spoofing + Packet Sniffing (Ettercap/Bettercap + Wireshark + `arpwatch`):**
   - Kali (`192.168.56.30`) performs ARP poisoning between `192.168.56.10` and `192.168.56.20`.
   - `arpwatch` on VM 1 logs `changed ethernet address` / `flip flop` alerts in real time; Wireshark only captures encrypted `TLSv1.3 Application Data`.
2. **Firewall & Port Probe (Nmap + `/var/log/ufw.log`):**
   - `sudo nmap -sS -sV -p 22,80,443,3000,5432 192.168.56.10` shows only `80` and `443` open (`22`, `3000`, `5432` filtered), with `[UFW BLOCK]` entries logged for `192.168.56.30`.
3. **Session Cookie Tampering:**
   - Altering 1 character of the session cookie in DevTools breaks the HMAC-SHA256 check, returns `401 Unauthorized`, forces re-login, and records `TAMPER_ALERT`.
4. **Database Loan Tampering & Recovery:**
   - Modifying an approved loan amount directly in PostgreSQL / Prisma Studio causes `/api/loans/[id]/verify` to flag `TAMPERING_DETECTED` (`VIEWED_TAMPER_ALERT`). IT Ops restores the verified signed snapshot via `/admin` (`TAMPER_RESOLVED`).
5. **Brute-Force Lockout:**
   - 5 consecutive failed logins trigger a 15-minute account lockout, visible in `/admin` for IT Ops unlock.
6. **Consented Phishing Simulation (Gophish / Controlled Email):**
   - Scoped strictly to consenting team members (Amir, Zeeshan, Hadeed) with prior written consent and a non-harvesting awareness landing page.
