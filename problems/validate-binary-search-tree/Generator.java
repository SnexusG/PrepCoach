import java.util.*;

/** Random binary tree (often a valid BST, often broken in one spot), as level order with nulls. */
class Generator {
    public static Object generate(Random rnd, int n) {
        n = Math.max(1, Math.min(n, 10_000));
        int shape = rnd.nextInt(3);
        TreeNode[] nodes = new TreeNode[n];
        TreeNode root = new TreeNode(0);
        nodes[0] = root;
        // attach each new node to a random free slot (shape 0), the newest node (1: long chain), or a recent one (2)
        List<int[]> free = new ArrayList<>(); // {parent index, side}
        free.add(new int[] {0, 0});
        free.add(new int[] {0, 1});
        for (int i = 1; i < n; i++) {
            int k;
            if (shape == 0) k = rnd.nextInt(free.size());
            else if (shape == 1) k = Math.max(0, free.size() - 1 - rnd.nextInt(Math.min(2, free.size())));
            else k = Math.max(0, free.size() - 1 - rnd.nextInt(Math.min(6, free.size())));
            int[] slot = free.get(k);
            free.set(k, free.get(free.size() - 1));
            free.remove(free.size() - 1);
            nodes[i] = new TreeNode(0);
            if (slot[1] == 0) nodes[slot[0]].left = nodes[i]; else nodes[slot[0]].right = nodes[i];
            free.add(new int[] {i, 0});
            free.add(new int[] {i, 1});
        }
        // distinct sorted values, assigned in order: a valid BST
        int mode = rnd.nextInt(3);
        TreeSet<Long> vals = new TreeSet<>();
        long lo = mode == 0 ? -n : mode == 1 ? Integer.MIN_VALUE : -1_000_000_000L;
        long hi = mode == 0 ? n : mode == 1 ? Integer.MAX_VALUE : 1_000_000_000L;
        if (hi - lo + 1 < n) { lo = Integer.MIN_VALUE; hi = Integer.MAX_VALUE; }
        while (vals.size() < n) vals.add(lo + (long) (rnd.nextDouble() * (hi - lo + 1)));
        Iterator<Long> it = vals.iterator();
        Deque<TreeNode> st = new ArrayDeque<>();
        List<TreeNode> inorder = new ArrayList<>();
        for (TreeNode t = root; t != null || !st.isEmpty(); ) {
            while (t != null) { st.push(t); t = t.left; }
            t = st.pop();
            t.val = (int) (long) it.next();
            inorder.add(t);
            t = t.right;
        }
        // half the time break it
        if (n > 1 && rnd.nextBoolean()) {
            int a = rnd.nextInt(n);
            switch (rnd.nextInt(4)) {
                case 0: inorder.get(a).val = inorder.get(rnd.nextInt(n)).val; break; // duplicate of another node
                case 1: { int b = rnd.nextInt(n); int tmp = inorder.get(a).val; inorder.get(a).val = inorder.get(b).val; inorder.get(b).val = tmp; break; }
                case 2: inorder.get(a).val = rnd.nextBoolean() ? Integer.MIN_VALUE : Integer.MAX_VALUE; break;
                default: inorder.get(a).val = (int) (inorder.get(a).val + (rnd.nextBoolean() ? 1 : -1)); break;
            }
        }
        List<Integer> level = new ArrayList<>();
        Deque<TreeNode> q = new ArrayDeque<>();
        List<TreeNode> order = new ArrayList<>();
        order.add(root);
        for (int i = 0; i < order.size(); i++) {
            TreeNode t = order.get(i);
            if (t == null) { level.add(null); continue; }
            level.add(t.val);
            order.add(t.left);
            order.add(t.right);
        }
        while (level.get(level.size() - 1) == null) level.remove(level.size() - 1);
        return new Object[] {level};
    }
}
