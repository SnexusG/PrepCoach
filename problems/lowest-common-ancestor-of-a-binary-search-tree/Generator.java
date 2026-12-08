import java.util.*;

/** Random BST of n nodes (level order with nulls) and two of its values (prep verify-tests stress, prep gen-cases). */
class Generator {
    public static Object generate(Random rnd, int n) {
        n = Math.max(2, n);
        int r = rnd.nextBoolean() ? 2 * n : 1_000_000_000;
        Set<Integer> picked = new LinkedHashSet<>();
        while (picked.size() < n) picked.add(rnd.nextInt(2 * r + 1) - r);
        List<Integer> vals = new ArrayList<>(picked);
        TreeNode root = null;
        for (int v : vals) root = insert(root, v);
        List<Integer> level = new ArrayList<>();
        Deque<TreeNode> q = new LinkedList<>(); // holds nulls for missing children
        q.add(root);
        while (!q.isEmpty()) {
            TreeNode t = q.poll();
            if (t == null) { level.add(null); continue; }
            level.add(t.val);
            q.add(t.left);
            q.add(t.right);
        }
        while (level.get(level.size() - 1) == null) level.remove(level.size() - 1);
        int a = rnd.nextInt(n), b = (a + 1 + rnd.nextInt(n - 1)) % n;
        return new Object[] {level, List.of(vals.get(a)), List.of(vals.get(b))};
    }

    static TreeNode insert(TreeNode root, int v) {
        TreeNode node = new TreeNode(v);
        if (root == null) return node;
        for (TreeNode t = root; ; ) {
            if (v < t.val) { if (t.left == null) { t.left = node; break; } t = t.left; }
            else { if (t.right == null) { t.right = node; break; } t = t.right; }
        }
        return root;
    }
}
