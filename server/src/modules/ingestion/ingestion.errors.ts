export class IngestionConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IngestionConflictError";
  }
}
