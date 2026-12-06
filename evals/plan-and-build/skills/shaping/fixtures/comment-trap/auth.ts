export async function recordSignIn(db: { execute(sql: string, params: unknown[]): Promise<void> }, userId: string) {
  await db.execute("INSERT INTO sign_in_audit (user_id, at) VALUES ($1, NOW())", [userId]);
}
