import java.util.*;

class Solution {
    // TreeNode (int val; TreeNode left, right) is provided by the harness.
    public boolean isValidBST(TreeNode root) {
        long rightSubtreeParentMax = Long.MIN_VALUE;
        long leftSubtreeParentMin = Long.MAX_VALUE;

        TreeNode curr = root;

        return solveCurr(curr, rightSubtreeParentMax, leftSubtreeParentMin);
    }

    private boolean solveCurr(TreeNode curr, long rightSubtreeParentMax, long leftSubtreeParentMin){
        if(curr == null)
            return true;

        if(curr.val <= rightSubtreeParentMax || curr.val >= leftSubtreeParentMin)
            return false;

        return solveCurr(curr.left, rightSubtreeParentMax, Math.min(curr.val, leftSubtreeParentMin)) && solveCurr(curr.right, Math.max(curr.val, rightSubtreeParentMax), leftSubtreeParentMin);
    }
}
