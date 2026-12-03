# Number of Islands — notes

Topic: Graphs · Difficulty: medium · https://leetcode.com/problems/number-of-islands/


## 2026-12-03
- Solved, 14/14, 1 hint (nudge). Graphs: DFS flood fill, marking visited cells as '2'.
- O(mn) time; O(mn) recursion stack in the worst case (not O(1)).
- Better space: BFS with a queue, marking cells when enqueued, holds at most O(min(m,n)).
- First idea (labels from left/top, fixed in passes) fails: islands that join later need more than two passes.
- Cleanup: `grid[i][j] != '2'` is redundant, and the helper can be `void`. The input grid is modified.
- Key insight: on first touching land, mark the whole island at once. A grid with neighbours is a graph.
