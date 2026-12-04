import { EventEmitter } from 'events';

export default class PDFDocumentMock extends EventEmitter {
  private readonly chunks: Buffer[] = [];

  constructor(_options?: unknown) {
    super();
  }

  font(_name: string): this {
    return this;
  }

  fontSize(_size: number): this {
    return this;
  }

  text(_value: string, _options?: unknown): this {
    return this;
  }

  moveDown(_lines?: number): this {
    return this;
  }

  end(): void {
    this.chunks.push(Buffer.from(`%PDF-1.7\n${'0'.repeat(2048)}\n%%EOF`, 'ascii'));
    for (const chunk of this.chunks) {
      this.emit('data', chunk);
    }
    this.emit('end');
  }
}
