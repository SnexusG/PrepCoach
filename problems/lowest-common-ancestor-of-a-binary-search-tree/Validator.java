import java.util.*;

/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(TreeNode root, TreeNode p, TreeNode q) {
        if (p == null || q == null) return "p and q are required";
        if (p.val == q.val) return "p and q must differ";
        // in-order walk without recursion (chains of 10^5 nodes): strictly increasing means a BST with unique values
        Deque<TreeNode> stack = new ArrayDeque<>();
        Set<Integer> vals = new HashSet<>();
        Long prev = null;
        for (TreeNode t = root; t != null || !stack.isEmpty(); ) {
            while (t != null) { stack.push(t); t = t.left; }
            t = stack.pop();
            if (prev != null && t.val <= prev) return "not a BST with unique values at " + t.val;
            if (t.val < -1_000_000_000 || t.val > 1_000_000_000) return "value out of range: " + t.val;
            prev = (long) t.val;
            vals.add(t.val);
            t = t.right;
        }
        if (vals.size() < 2 || vals.size() > 100_000) return "tree must have 2..100000 nodes, has " + vals.size();
        if (!vals.contains(p.val) || !vals.contains(q.val)) return "p or q is not in the tree";
        return null;
    }
}
