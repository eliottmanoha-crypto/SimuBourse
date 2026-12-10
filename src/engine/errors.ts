import type { FieldError } from "./types";

export class InputError extends Error {
  readonly errors: FieldError[];

  constructor(errors: FieldError[]) {
    super(errors.map((error) => error.message).join(" "));
    this.name = "InputError";
    this.errors = errors;
  }
}
