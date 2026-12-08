import java.util.*;

class Solution {
    public List<List<Integer>> levelOrder(TreeNode root) {
        List<List<Integer>> levelOrderList = new ArrayList<>();

        if(root == null){
            return levelOrderList;
        }

        Queue<TreeNode> nodeQueue = new ArrayDeque<>();
        nodeQueue.offer(root);
        while(!nodeQueue.isEmpty()){
            int nextElements = 0;
            List<Integer> currLevel = new ArrayList<>();
            int currLevelSize = nodeQueue.size();
            while(currLevelSize != 0){
                TreeNode curr = nodeQueue.poll();
                currLevel.add(curr.val);
                if(curr.left != null){
                    nodeQueue.offer(curr.left);
                }
                if(curr.right != null){
                    nodeQueue.offer(curr.right);
                }
                currLevelSize-=1;
            }

            levelOrderList.add(currLevel);
        }

        return levelOrderList;
    }
}
