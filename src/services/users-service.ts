import { eq } from "drizzle-orm";
import { db } from "../db/index";
import { sessions, users } from "../db/schema";

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
}

export class EmailAlreadyExistsError extends Error {
  /** Membuat error saat email yang dipakai untuk mendaftar sudah terdaftar. */
  constructor() {
    super("Email sudah terdaftar");
    this.name = "EmailAlreadyExistsError";
  }
}

/**
 * Mendaftarkan pengguna baru setelah memeriksa ketersediaan email.
 * Password disimpan sebagai hash bcrypt.
 *
 * @throws {EmailAlreadyExistsError} Jika email sudah terdaftar.
 */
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
  /** Membuat error login tanpa mengungkap apakah email atau password yang salah. */
  constructor() {
    super("Email atau password salah");
    this.name = "InvalidCredentialsError";
  }
}

/**
 * Memverifikasi email dan password, lalu membuat sesi baru tanpa menutup sesi lain.
 *
 * @returns Token sesi yang digunakan untuk mengakses profil dan melakukan logout.
 * @throws {InvalidCredentialsError} Jika email tidak terdaftar atau password salah.
 */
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

export interface CurrentUser {
  id: number;
  name: string;
  email: string;
  created_at: Date;
}

export class UnauthorizedError extends Error {
  /** Membuat error saat token tidak dapat digunakan untuk mengakses sesi. */
  constructor() {
    super("Unauthorized");
    this.name = "UnauthorizedError";
  }
}

/**
 * Mengambil profil pengguna berdasarkan token sesi.
 *
 * @returns ID, nama, email, dan waktu pembuatan akun tanpa menyertakan hash password.
 * @throws {UnauthorizedError} Jika token kosong atau sesi tidak ditemukan.
 */
export async function getCurrentUser(token: string): Promise<CurrentUser> {
  const normalizedToken = token.trim();
  if (!normalizedToken) {
    throw new UnauthorizedError();
  }

  const result = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      createdAt: users.createdAt,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.token, normalizedToken))
    .limit(1);

  const user = result[0];
  if (!user) {
    throw new UnauthorizedError();
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    created_at: user.createdAt,
  };
}

/**
 * Mengakhiri sesi dengan menghapus token yang diberikan dari database.
 * Sesi lain milik pengguna tetap aktif.
 *
 * @throws {UnauthorizedError} Jika token kosong atau sesi sudah tidak ada.
 */
export async function logoutUser(token: string): Promise<void> {
  const normalizedToken = token.trim();
  if (!normalizedToken) {
    throw new UnauthorizedError();
  }

  const [result] = await db
    .delete(sessions)
    .where(eq(sessions.token, normalizedToken));
  if (result.affectedRows === 0) {
    throw new UnauthorizedError();
  }
}
