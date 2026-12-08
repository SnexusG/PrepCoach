import java.util.ArrayDeque;
import java.util.Deque;

/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(TreeNode root) {
        int count = 0;
        Deque<TreeNode> q = new ArrayDeque<>();
        if (root != null) q.add(root);
        while (!q.isEmpty()) {
            TreeNode t = q.poll();
            if (++count > 2000) return "more than 2000 nodes";
            if (t.val < -1000 || t.val > 1000) return "value out of range: " + t.val;
            if (t.left != null) q.add(t.left);
            if (t.right != null) q.add(t.right);
        }
        return null;
    }
}
