import { z } from "zod";
import {
  CLIENT_ADDRESS_NOT_AVAILABLE,
  UNKNOWN_CLIENT_IP,
  getClientIP,
} from "./rate-limit";

const signInEmail = z.string().trim().max(254).email();

export function signInEmailKey(email: string): string {
  return `signin:email:${email.trim().toLowerCase()}`;
}

export function signInEmailKeyFor(value: unknown): string | null {
  const email = signInEmail.safeParse(value);
  return email.success ? signInEmailKey(email.data) : null;
}

export function signInAddressKey(request: Request): string | null {
  const address = getClientIP(request);
  if (
    address === CLIENT_ADDRESS_NOT_AVAILABLE ||
    address === UNKNOWN_CLIENT_IP
  ) {
    return null;
  }
  return `signin:address:${address}`;
}
