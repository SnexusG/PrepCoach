import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/** Random tree of up to n nodes, in level order with nulls (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        int r = rnd.nextBoolean() ? 3 : 1000;
        int fill = 5 + rnd.nextInt(5); // chance in 10 that a child slot holds a node: bushy to chain-like
        List<Integer> out = new ArrayList<>();
        if (n > 0) out.add(rnd.nextInt(2 * r + 1) - r);
        int placed = out.size(), open = placed; // open: nodes whose two child slots are not written yet
        while (open > 0 && placed < n) {
            for (int s = 0; s < 2; s++) {
                if (placed < n && rnd.nextInt(10) < fill) {
                    out.add(rnd.nextInt(2 * r + 1) - r);
                    placed++;
                    open++;
                } else out.add(null);
            }
            open--;
        }
        while (!out.isEmpty() && out.get(out.size() - 1) == null) out.remove(out.size() - 1);
        return new Object[] {out};
    }
}
