import java.util.List;

/** Constraints check for every test input (run by prep verify-tests). Takes the raw ops and args lists. */
class Validator {
    public static String validate(Object opsJson, Object argsJson) {
        List<?> ops = (List<?>) opsJson, args = (List<?>) argsJson;
        if (ops.size() != args.size()) return "ops and args differ in length";
        if (ops.isEmpty() || !"LRUCache".equals(ops.get(0))) return "the first op must be LRUCache";
        if (ops.size() - 1 > 200_000) return "more than 2*10^5 calls";
        for (int i = 0; i < ops.size(); i++) {
            List<?> a = (List<?>) args.get(i);
            String op = (String) ops.get(i);
            int want = op.equals("put") ? 2 : 1;
            if (i > 0 && !op.equals("get") && !op.equals("put")) return "unknown op " + op;
            if (a.size() != want) return op + " #" + i + " needs " + want + " argument(s)";
            long first = ((Number) a.get(0)).longValue();
            if (i == 0 && (first < 1 || first > 3000)) return "capacity must be 1..3000, got " + first;
            if (i > 0 && (first < 0 || first > 10_000)) return "key out of range: " + first;
            if (want == 2 && (((Number) a.get(1)).longValue() < 0 || ((Number) a.get(1)).longValue() > 100_000)) return "value out of range: " + a.get(1);
        }
        return null;
    }
}
