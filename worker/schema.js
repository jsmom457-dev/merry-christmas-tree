// Idempotent initialization of the new D1 database; never deletes existing rows.
export const schema = [
  "CREATE TABLE IF NOT EXISTS trees (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, created_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS letters (id TEXT PRIMARY KEY NOT NULL, tree_id TEXT NOT NULL REFERENCES trees(id), sender TEXT NOT NULL, question TEXT NOT NULL, answer TEXT NOT NULL, design INTEGER NOT NULL, created_at INTEGER NOT NULL, visitor_id TEXT, sender_key TEXT)",
  "CREATE INDEX IF NOT EXISTS letters_tree ON letters(tree_id, created_at)",
  "CREATE UNIQUE INDEX IF NOT EXISTS letters_tree_visitor_unique ON letters(tree_id, visitor_id)",
  "CREATE UNIQUE INDEX IF NOT EXISTS letters_tree_sender_unique ON letters(tree_id, sender_key)"
];
let ready;
export function initialize(db) {
  if (!ready) ready = db.batch(schema.map(sql => db.prepare(sql))).catch(error => { ready = undefined; throw error; });
  return ready;
}
