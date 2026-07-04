/// <reference types="vite/client" />

interface ImportMetaEnv {
  // EmailJS
  readonly VITE_EMAILJS_SERVICE_ID: string
  readonly VITE_EMAILJS_TEMPLATE_ID: string
  readonly VITE_EMAILJS_PUBLIC_KEY: string
  readonly VITE_EMAILJS_WORKFLOW_TEMPLATE_ID: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
