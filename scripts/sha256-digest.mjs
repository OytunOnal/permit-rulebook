// @level infrastructure
/**
 * The sha256 the carry checks bytes by, over Node's own crypto: the command
 * hands it to the carry as `digestOf`, so the carry's inner levels reach no
 * module outside the project.
 */
import { createHash } from "node:crypto";

/** The sha256 of some bytes, as lowercase hex: how the digest list spells it. */
export const hashSha256Hex = (bytes) => createHash("sha256").update(bytes).digest("hex");
