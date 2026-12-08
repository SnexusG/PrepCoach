import java.util.*;

/** m distinct values with distinct frequencies 1..m (so any k has a unique answer), about n numbers in all (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        int m = 1;
        while ((m + 1) * (m + 2) / 2 <= Math.max(1, n)) m++;
        m = 1 + rnd.nextInt(m);
        int r = rnd.nextBoolean() ? Math.max(m, 5) : 10_000;
        Set<Integer> picked = new LinkedHashSet<>();
        while (picked.size() < m) picked.add(rnd.nextInt(2 * r + 1) - r);
        List<Integer> freqs = new ArrayList<>();
        for (int f = 1; f <= m; f++) freqs.add(f);
        Collections.shuffle(freqs, rnd);
        List<Integer> all = new ArrayList<>();
        int i = 0;
        for (int v : picked) for (int f = freqs.get(i++); f > 0; f--) all.add(v);
        Collections.shuffle(all, rnd);
        return new Object[] {all.stream().mapToInt(Integer::intValue).toArray(), 1 + rnd.nextInt(m)};
    }
}
