import { describe, expect, it } from "vitest";
import {
  csvLine,
  detectDateFormat,
  detectDelimiter,
  duplicateKey,
  exportCSV,
  guessColumns,
  mapRows,
  parseCSV,
  parseDate,
  parseSignedAmount,
  type CsvMapping,
} from "../src/lib/csv";
import { category, txn } from "./helpers";

describe("parseCSV", () => {
  it("handles quotes, doubled quotes, commas and line breaks in fields", () => {
    const text =
      'date,note,amount\r\n2026-12-01,"Kottu, cheese ""special""",1500\r\n2026-12-02,"two\nlines",20\n';
    expect(parseCSV(text)).toEqual([
      ["date", "note", "amount"],
      ["2026-12-01", 'Kottu, cheese "special"', "1500"],
      ["2026-12-02", "two\nlines", "20"],
    ]);
  });
  it("drops a byte order mark and blank lines, and keeps empty fields", () => {
    expect(parseCSV("\uFEFFa,b\n\n,x\n1,\r\n")).toEqual([
      ["a", "b"],
      ["", "x"],
      ["1", ""],
    ]);
  });
  it("reads a last line without a newline and old Mac line ends", () => {
    expect(parseCSV("a,b\r1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
  it("detects semicolons, tabs and pipes", () => {
    expect(detectDelimiter("a;b;c\n1;2;3")).toBe(";");
    expect(detectDelimiter("a\tb\n1\t2")).toBe("\t");
    expect(detectDelimiter("a|b\n1|2")).toBe("|");
    expect(detectDelimiter('"x;y",b,c\n1,2,3')).toBe(",");
    expect(parseCSV("a;b\n1,5;2", ";")).toEqual([
      ["a", "b"],
      ["1,5", "2"],
    ]);
  });
});

describe("csvLine", () => {
  it("quotes when needed and blocks spreadsheet formulas", () => {
    expect(csvLine(["plain", 'say "hi"', "a,b", 12.5])).toBe('plain,"say ""hi""","a,b",12.5');
    expect(csvLine(["=SUM(A1)", "+1", "-x", "@cmd"])).toBe("'=SUM(A1),'+1,'-x,'@cmd");
    expect(csvLine([-12])).toBe("-12");
  });
});

describe("dates", () => {
  it.each([
    ["2026-12-01", "YYYY-MM-DD", "2026-12-01"],
    ["01/12/2026", "DD/MM/YYYY", "2026-12-01"],
    ["12/25/2026", "MM/DD/YYYY", "2026-12-25"],
    ["1-2-26", "DD-MM-YYYY", "2026-02-01"],
    ["31.12.2026", "DD.MM.YYYY", "2026-12-31"],
    ["2026/12/01", "YYYY/MM/DD", "2026-12-01"],
    ["5 Dec 2026", "DD MMM YYYY", "2026-12-05"],
    ["05-December-2026", "DD MMM YYYY", "2026-12-05"],
    ["2026-12-01 14:30:00", "YYYY-MM-DD", "2026-12-01"],
    ["2026-12-01T09:00", "YYYY-MM-DD", "2026-12-01"],
  ] as const)("%s as %s", (input, format, want) => {
    expect(parseDate(input, format)).toBe(want);
  });
  it.each([
    ["31/02/2026", "DD/MM/YYYY"],
    ["2026-13-01", "YYYY-MM-DD"],
    ["26-12-01", "YYYY-MM-DD"],
    ["12/2026", "DD/MM/YYYY"],
    ["5 Foo 2026", "DD MMM YYYY"],
    ["hello", "DD MMM YYYY"],
  ] as const)("rejects %s as %s", (input, format) => {
    expect(parseDate(input, format)).toBeNull();
  });
  it("detects formats, preferring day first", () => {
    expect(detectDateFormat(["2026-12-01", "2026-12-31"])).toBe("YYYY-MM-DD");
    expect(detectDateFormat(["03/04/2026", "13/04/2026"])).toBe("DD/MM/YYYY");
    expect(detectDateFormat(["03/04/2026", "04/13/2026"])).toBe("MM/DD/YYYY");
    expect(detectDateFormat(["", " "])).toBeNull();
    expect(detectDateFormat(["soon"])).toBeNull();
  });
});

describe("parseSignedAmount", () => {
  it.each([
    ["1,234.50", 123450],
    ["-1,234.50", -123450],
    ["(12.00)", -1200],
    ["12.00-", -1200],
    ["+5", 500],
    ["Rs. 1,200.00", 120000],
    ["LKR -500", -50000],
    ["500.00 DR", -50000],
    ["500.00 CR", 50000],
    ["\u2212300", -30000],
    [".75", 75],
    ["10.005", 1001],
    ["10.004", 1000],
  ])("%s → %i", (input, want) => {
    expect(parseSignedAmount(input, 2)).toBe(want);
  });
  it("reads a decimal comma", () => {
    expect(parseSignedAmount("1.234,56", 2, true)).toBe(123456);
    expect(parseSignedAmount("-0,5", 2, true)).toBe(-50);
  });
  it.each(["", "abc", "1.2.3", "--", "12,34.5x"])("rejects %s", (input) => {
    expect(parseSignedAmount(input, 2)).toBeNull();
  });
});

describe("guessColumns", () => {
  it("reads common bank headers", () => {
    expect(guessColumns(["Txn Date", "Description", "Amount"])).toMatchObject({
      date: 0,
      note: 1,
      amount: 2,
      debit: -1,
      credit: -1,
    });
    expect(guessColumns(["Date", "Narration", "Withdrawals", "Deposits", "Balance"])).toMatchObject(
      {
        date: 0,
        note: 1,
        amount: -1,
        debit: 2,
        credit: 3,
      },
    );
    expect(guessColumns(["when", "what", "category"])).toMatchObject({ date: -1, category: 2 });
  });
});

const cats = [
  category({ id: "cat-food", key: "food" }),
  category({ id: "cat-other", key: "other" }),
  category({ id: "cat-pets", name: "Pets" }),
  category({ id: "cat-salary", key: "salary", kind: "income" }),
  category({ id: "cat-otherIncome", key: "otherIncome", kind: "income" }),
];

const base: CsvMapping = {
  hasHeader: true,
  date: 0,
  dateFormat: "DD/MM/YYYY",
  amount: 2,
  debit: -1,
  credit: -1,
  negativeIs: "expense",
  note: 1,
  category: 3,
  decimalComma: false,
  accountId: "acc-bank",
  currency: "LKR",
  rateToHome: 1,
  expenseCategoryId: "cat-other",
  incomeCategoryId: "cat-otherIncome",
};

describe("mapRows", () => {
  const rows = parseCSV(
    [
      "Date,Description,Amount,Category",
      "01/12/2026,Supermarket,-2500.00,Food",
      '02/12/2026,"Salary, December","185,000.00",salary',
      "03/12/2026,Vet,-1500,PETS",
      "04/12/2026,Mystery,-99,",
      "32/12/2026,Bad date,-1,",
      "05/12/2026,Bad amount,abc,",
      "06/12/2026,Zero,0,",
    ].join("\n"),
  );
  const out = mapRows(rows, base, cats, "LKR");
  it("turns rows into transactions", () => {
    expect(out[0]!.txn).toEqual({
      type: "expense",
      amount: 250000,
      currency: "LKR",
      rateToHome: 1,
      categoryId: "cat-food",
      accountId: "acc-bank",
      date: "2026-12-01",
      note: "Supermarket",
    });
    expect(out[1]!.txn).toMatchObject({
      type: "income",
      amount: 18500000,
      categoryId: "cat-salary",
      note: "Salary, December",
    });
    expect(out[2]!.txn?.categoryId).toBe("cat-pets");
    expect(out[3]!.txn?.categoryId).toBe("cat-other");
  });
  it("reports rows it cannot read, with line numbers", () => {
    expect(out.slice(4).map((r) => [r.line, r.error?.split(" ")[0]])).toEqual([
      [6, "date"],
      [7, "the"],
      [8, "the"],
    ]);
  });
  it("reads separate money out and money in columns", () => {
    const r = parseCSV(
      "Date;Details;Out;In\n2026-12-01;ATM;2 000,00;\n2026-12-02;Refund;;150,50\n2026-12-03;Both;1,00;x",
    );
    const m = mapRows(
      r,
      {
        ...base,
        dateFormat: "YYYY-MM-DD",
        amount: -1,
        debit: 2,
        credit: 3,
        category: -1,
        decimalComma: true,
      },
      cats,
      "LKR",
    );
    expect(m[0]!.txn).toMatchObject({ type: "expense", amount: 200000 });
    expect(m[1]!.txn).toMatchObject({ type: "income", amount: 15050 });
    expect(m[2]!.error).toBeDefined();
  });
  it("can treat negative amounts as income, and foreign currency rows", () => {
    const r = parseCSV("01/12/2026,Card payment,-100");
    const m = mapRows(
      r,
      {
        ...base,
        hasHeader: false,
        negativeIs: "income",
        currency: "USD",
        rateToHome: 300,
        category: -1,
      },
      cats,
      "LKR",
    );
    expect(m[0]!.txn).toMatchObject({
      type: "income",
      amount: 10000,
      currency: "USD",
      rateToHome: 300,
    });
  });
});

describe("exportCSV", () => {
  it("writes a header and one line per transaction, newest first", () => {
    const label = (x: { name: string; key?: string }) => x.name || x.key || "";
    const csv = exportCSV(
      [
        txn({ date: "2026-12-01", amount: 150050, note: "=cmd" }),
        txn({
          date: "2026-12-02",
          type: "transfer",
          categoryId: "",
          accountId: "acc-bank",
          toAccountId: "acc-cash",
          amount: 1000,
          currency: "USD",
          rateToHome: 300,
        }),
      ],
      [category({ id: "cat-food", key: "food" })],
      [
        { id: "acc-cash", name: "", key: "cash", currency: "LKR", order: 0 },
        { id: "acc-bank", name: "My bank", currency: "LKR", order: 1 },
      ],
      "LKR",
      label,
    );
    expect(csv.split("\r\n")).toEqual([
      "date,type,amount,currency,rate_to_home,amount_LKR,category,account,to_account,note",
      "2026-12-02,transfer,10.00,USD,300,3000.00,,My bank,cash,",
      "2026-12-01,expense,1500.50,LKR,1,1500.50,food,cash,,'=cmd",
      "",
    ]);
    // What we export can be imported again.
    const back = parseCSV(csv);
    expect(back[2]![2]).toBe("1500.50");
  });
});

describe("duplicateKey", () => {
  it("matches the same bank line", () => {
    expect(duplicateKey(txn({ note: " Bus " }))).toBe(duplicateKey(txn({ note: "bus" })));
    expect(duplicateKey(txn({ amount: 1 }))).not.toBe(duplicateKey(txn({ amount: 2 })));
  });
});
