import java.util.*;

/** Constraints check for every test input (run by prep verify-tests). */
class Validator {
    public static String validate(TreeNode root) {
        if (root == null) return "tree must have 1..10000 nodes, has 0";
        int count = 0;
        Deque<TreeNode> stack = new ArrayDeque<>();
        stack.push(root);
        while (!stack.isEmpty()) {
            TreeNode t = stack.pop();
            count++;
            if (count > 10_000) return "tree must have 1..10000 nodes, has more";
            if (t.left != null) stack.push(t.left);
            if (t.right != null) stack.push(t.right);
        }
        return null;
    }
}
