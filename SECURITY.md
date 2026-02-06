# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

We take security vulnerabilities seriously. If you discover a security issue, please report it responsibly.

### How to Report

1. **Do NOT** open a public GitHub issue for security vulnerabilities
2. Email security concerns to: **security@appmeee.com**
3. Include as much detail as possible:
   - Description of the vulnerability
   - Steps to reproduce
   - Potential impact
   - Suggested fix (if any)

### What to Expect

- **Acknowledgment**: Within 48 hours of your report
- **Initial Assessment**: Within 7 days
- **Resolution Timeline**: Depends on severity
  - Critical: 24-72 hours
  - High: 7 days
  - Medium: 30 days
  - Low: 90 days

### After Reporting

- We will investigate and validate the vulnerability
- We will keep you informed of our progress
- Once fixed, we will publicly acknowledge your contribution (unless you prefer to remain anonymous)
- We do not currently offer a bug bounty program

### Scope

The following are in scope:

- AppMeee web application
- AppMeee desktop application
- Browser extension
- Matrix bridge integrations
- API endpoints

The following are out of scope:

- Third-party services (Matrix Synapse, Mautrix bridges)
- Social engineering attacks
- Denial of service attacks
- Issues in dependencies (report to upstream maintainers)

## Security Best Practices

When self-hosting AppMeee:

1. **Keep secrets secure** - Never commit `.env` files or expose API keys
2. **Use HTTPS** - Always run behind TLS in production
3. **Update regularly** - Apply security patches promptly
4. **Encrypt at rest** - Enable database encryption
5. **Audit logs** - Monitor the `AuditLog` table for suspicious activity
