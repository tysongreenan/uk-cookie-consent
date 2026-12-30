// jsdom 25 has no published types. These are the parts our tests use.
declare module 'jsdom' {
  export class VirtualConsole {
    on(type: string, callback: (error: Error) => void): void
  }
  export class JSDOM {
    constructor(html?: string)
    readonly window: { document: Document }
  }
}
