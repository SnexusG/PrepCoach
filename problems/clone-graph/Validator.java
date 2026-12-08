import java.util.*;

/** Constraints check for every test input (run by prep verify-tests). Takes the raw adjacency list. */
class Validator {
    public static String validate(Object adjacency) {
        List<?> rows = (List<?>) adjacency;
        int n = rows.size();
        if (n > 100) return "more than 100 nodes";
        List<Set<Integer>> adj = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            Set<Integer> s = new HashSet<>();
            for (Object o : (List<?>) rows.get(i)) {
                int j = ((Number) o).intValue();
                if (j < 1 || j > n) return "node " + (i + 1) + " has neighbour " + j + " outside 1.." + n;
                if (j == i + 1) return "self-loop on node " + j;
                if (!s.add(j)) return "repeated edge " + (i + 1) + "-" + j;
            }
            adj.add(s);
        }
        for (int i = 0; i < n; i++) for (int j : adj.get(i)) if (!adj.get(j - 1).contains(i + 1)) return "edge " + (i + 1) + "-" + j + " is one-way";
        if (n == 0) return null;
        boolean[] seen = new boolean[n + 1];
        Deque<Integer> q = new ArrayDeque<>(List.of(1));
        seen[1] = true;
        int reached = 1;
        while (!q.isEmpty()) for (int j : adj.get(q.poll() - 1)) if (!seen[j]) { seen[j] = true; reached++; q.add(j); }
        return reached == n ? null : "only " + reached + " of " + n + " nodes are reachable from node 1";
    }
}
