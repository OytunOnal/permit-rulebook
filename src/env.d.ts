/// <reference types="astro/client" />

/**
 * `import.meta.env.SITE` and `import.meta.env.BASE_URL` are what the site reads
 * to know where it lives. They have to be written in exactly that form: Vite
 * replaces the literal member expression at build time, and a dynamic read —
 * `(import.meta as {...}).env?.BASE_URL` — is not replaced and returns
 * nothing, which builds every link root-based.
 */
interface ImportMetaEnv {
  readonly SITE?: string;
  readonly BASE_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
