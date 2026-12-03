# Lowest Common Ancestor of a Binary Search Tree

Medium · https://leetcode.com/problems/lowest-common-ancestor-of-a-binary-search-tree/

You are given the root of a binary search tree and two nodes `p` and `q` whose values are in the tree.
Return their lowest common ancestor: the deepest node that has both `p` and `q` in its subtree
(a node counts as part of its own subtree).

## Constraints
- 2 to 100,000 nodes
- `-1,000,000,000 <= Node.val <= 1,000,000,000`, all values unique
- `p.val != q.val`, and both values exist in the tree
- In this harness `p` and `q` are separate objects from the nodes in the tree: match them by value.

## Examples
Tree `[8,4,12,2,6,10,14]` (level order)
- `p = 2`, `q = 6` → `4`
- `p = 4`, `q = 6` → `4`
- `p = 2`, `q = 14` → `8`

## Signature
```java
public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q)
```
