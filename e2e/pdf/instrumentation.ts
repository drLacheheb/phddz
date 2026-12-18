// Only the current page's canvas prototype is affected. Restore the native
// setter before throwing so retry uses the actual browser renderer.
export function failSecondPageOnce() {
  const prototype = HTMLCanvasElement.prototype
  const width = Object.getOwnPropertyDescriptor(prototype, 'width')
  if (!width?.set) {
    throw new Error('Missing canvas width setter')
  }
  Object.defineProperty(prototype, 'width', {
    ...width,
    set(this: HTMLCanvasElement, value: number) {
      if (this.closest('[data-pdf-page="2"]')) {
        Object.defineProperty(prototype, 'width', width)
        throw new Error('Simulated canvas allocation failure')
      }
      width.set?.call(this, value)
    }
  })
}
