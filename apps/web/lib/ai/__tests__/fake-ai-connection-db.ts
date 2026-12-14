export interface FakeAIConnectionRow {
  id: string;
  userId: string;
  kind: string;
  provider: string;
  model: string | null;
  credentials: string | null;
  keyLastFour: string | null;
  createdAt: Date;
  updatedAt: Date;
}

type RowData = Omit<FakeAIConnectionRow, "id" | "createdAt" | "updatedAt">;
type Selection = Partial<Record<keyof FakeAIConnectionRow, boolean>>;

interface UpsertArgs {
  where: { userId: string };
  create: RowData;
  update: Partial<RowData>;
  select?: Selection;
}

const rowKeys: Array<keyof FakeAIConnectionRow> = [
  "id",
  "userId",
  "kind",
  "provider",
  "model",
  "credentials",
  "keyLastFour",
  "createdAt",
  "updatedAt",
];

function pick(
  row: FakeAIConnectionRow,
  select?: Selection,
): Partial<FakeAIConnectionRow> {
  if (!select) return { ...row };
  const picked: Partial<FakeAIConnectionRow> = {};
  for (const key of rowKeys) {
    if (select[key]) Object.assign(picked, { [key]: row[key] });
  }
  return picked;
}

const startOfTest = Date.parse("2026-12-10T12:00:00.000Z");
const rows = new Map<string, FakeAIConnectionRow>();
const upsertCalls: UpsertArgs[] = [];
let clock = startOfTest;
let nextId = 1;

export const fakeAIConnectionDb = {
  rows,
  upsertCalls,
  reset() {
    rows.clear();
    upsertCalls.length = 0;
    clock = startOfTest;
  },
  prisma: {
    aiConnection: {
      findUnique: async (args: {
        where: { userId: string };
        select?: Selection;
      }) => {
        const row = rows.get(args.where.userId);
        return row ? pick(row, args.select) : null;
      },
      upsert: async (args: UpsertArgs) => {
        upsertCalls.push(args);
        clock += 60_000;
        const existing = rows.get(args.where.userId);
        const row: FakeAIConnectionRow = existing
          ? { ...existing, ...args.update, updatedAt: new Date(clock) }
          : {
              ...args.create,
              id: `connection-${nextId++}`,
              createdAt: new Date(clock),
              updatedAt: new Date(clock),
            };
        rows.set(args.where.userId, row);
        return pick(row, args.select);
      },
      deleteMany: async (args: { where: { userId: string } }) => {
        const existed = rows.delete(args.where.userId);
        return { count: existed ? 1 : 0 };
      },
    },
  },
};
