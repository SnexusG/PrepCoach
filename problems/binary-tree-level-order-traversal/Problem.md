# Binary Tree Level Order Traversal
**Medium** · [Original](https://leetcode.com/problems/binary-tree-level-order-traversal/)

Given the `root` of a binary tree, return its values grouped by depth: one list per level,
from the root's level downwards, each list ordered left to right.

## Constraints
- The tree has between `0` and `2000` nodes.
- `-1000 <= Node.val <= 1000`

## Examples
- `root = [5,3,8,1,null,null,9]` → `[[5],[3,8],[1,9]]`
- `root = [7]` → `[[7]]`
- `root = []` → `[]`

## Signature
`public List<List<Integer>> levelOrder(TreeNode root)`
