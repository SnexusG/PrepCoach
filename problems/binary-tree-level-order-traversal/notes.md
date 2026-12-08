# Binary Tree Level Order Traversal — notes

Topic: Trees · Difficulty: medium · https://leetcode.com/problems/binary-tree-level-order-traversal/


## 2026-12-07
- 12/12, BFS with a queue, one list per level. O(n) time, O(n) space (widest level is about n/2).
- First idea, a -1 end-of-level marker, fails: the queue holds nodes and -1 is a legal value.
- Simpler: at the start of each level, `int size = nodeQueue.size();` then loop that many times. No counters needed.
- Pin down edge cases (empty tree, value range) before planning.
