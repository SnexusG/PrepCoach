import java.util.*;

/** n random calls on a small cache with few keys, so evictions and refreshes happen (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        int capacity = 1 + rnd.nextInt(n < 50 ? 3 : 3000), keys = n < 50 ? 5 : 10_001;
        List<String> ops = new ArrayList<>(List.of("LRUCache"));
        List<List<Integer>> args = new ArrayList<>();
        args.add(List.of(capacity));
        for (int i = 0; i < n; i++) {
            if (rnd.nextBoolean()) {
                ops.add("put");
                args.add(List.of(rnd.nextInt(keys), rnd.nextInt(n < 50 ? 10 : 100_001)));
            } else {
                ops.add("get");
                args.add(List.of(rnd.nextInt(keys)));
            }
        }
        Map<String, Object> m = new HashMap<>();
        m.put("ops", ops);
        m.put("args", args);
        return m;
    }
}
