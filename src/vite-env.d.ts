/// <reference types="vite/client" />

// Vite ?url query imports
declare module '*?url' {
  const src: string
  export default src
}

// JSON imports
declare module '*.json' {
  const value: unknown
  export default value
}
