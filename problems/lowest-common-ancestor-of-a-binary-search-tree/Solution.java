import java.util.*;

class Solution {
    // TreeNode (int val; TreeNode left, right) is provided by the harness.
    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
        
        Set<Integer> visitedNodes = new HashSet<>();
        
        TreeNode ans = root;
        TreeNode curr = root;

        // find p
        while(true){
            visitedNodes.add(curr.val);
            if(p.val < curr.val){
                curr = curr.left;
            }else if(p.val > curr.val){
                curr = curr.right;
            }else{
                break;
            }
        }

        curr = root;

        // find q
        while(true){
            if(visitedNodes.contains(curr.val)){
                ans = curr;
            }
            if(q.val < curr.val){
                curr = curr.left;
            }else if(q.val > curr.val){
                curr = curr.right;
            }else{
                break;
            }
        }

        return ans;
    }
}
