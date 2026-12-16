# Validate Binary Search Tree

Medium · https://leetcode.com/problems/validate-binary-search-tree/

Given the root of a binary tree, decide whether it is a valid binary search tree.

A valid BST satisfies, for every node:
- every value in its left subtree is strictly less than the node's value;
- every value in its right subtree is strictly greater than the node's value;
- both subtrees are themselves valid BSTs.

## Constraints
- 1 to 10,000 nodes
- `-2^31 <= Node.val <= 2^31 - 1`

## Examples
- `[2,1,3]` → `true`
- `[5,1,4,null,null,3,6]` → `false`
- `[5,4,6,null,null,3,7]` → `false`

## Signature
```java
public boolean isValidBST(TreeNode root)
```
