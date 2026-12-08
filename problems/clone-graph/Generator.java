import java.util.*;

/** Random connected graph of n nodes as a 1-indexed adjacency list (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        n = Math.min(n, 100);
        List<TreeSet<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) adj.add(new TreeSet<>());
        for (int i = 1; i < n; i++) link(adj, i, rnd.nextInt(i)); // a random spanning tree keeps it connected
        double extra = rnd.nextDouble() * 0.5;
        for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++) if (rnd.nextDouble() < extra) link(adj, i, j);
        List<List<Integer>> rows = new ArrayList<>();
        for (TreeSet<Integer> s : adj) {
            List<Integer> row = new ArrayList<>(s);
            Collections.shuffle(row, rnd);
            rows.add(row);
        }
        return new Object[] {rows};
    }

    static void link(List<TreeSet<Integer>> adj, int a, int b) {
        adj.get(a).add(b + 1);
        adj.get(b).add(a + 1);
    }
}
