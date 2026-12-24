import { eq } from "drizzle-orm";
import { db } from "../db/index";
import { sessions, users } from "../db/schema";

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
}

export class EmailAlreadyExistsError extends Error {
  constructor() {
    super("Email sudah terdaftar");
    this.name = "EmailAlreadyExistsError";
  }
}

/** Registers a new user with a bcrypt-hashed password. */
export async function registerUser(input: RegisterUserInput): Promise<void> {
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  if (existing.length > 0) {
    throw new EmailAlreadyExistsError();
  }

  const hashedPassword = await Bun.password.hash(input.password, {
    algorithm: "bcrypt",
  });

  await db.insert(users).values({
    name: input.name,
    email: input.email,
    password: hashedPassword,
  });
}

export interface LoginUserInput {
  email: string;
  password: string;
}

export class InvalidCredentialsError extends Error {
  constructor() {
    super("Email atau password salah");
    this.name = "InvalidCredentialsError";
  }
}

/** Verifies user credentials and creates a new session token. */
export async function loginUser(input: LoginUserInput): Promise<string> {
  const result = await db
    .select({ id: users.id, password: users.password })
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  const user = result[0];
  if (!user) {
    throw new InvalidCredentialsError();
  }

  const isValid = await Bun.password.verify(input.password, user.password);
  if (!isValid) {
    throw new InvalidCredentialsError();
  }

  const token = crypto.randomUUID();
  await db.insert(sessions).values({
    token,
    userId: user.id,
  });

  return token;
}
