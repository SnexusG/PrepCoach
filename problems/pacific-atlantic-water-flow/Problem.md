# Pacific Atlantic Water Flow

**Medium** · [Original](https://leetcode.com/problems/pacific-atlantic-water-flow/)

An island is modelled as an `m x n` grid of heights, where `heights[r][c]` is the height of the cell at row `r`,
column `c`. One ocean touches the **top row and left column** of the grid; a second ocean touches the **bottom row
and right column**.

Rain falling on a cell flows to any of its four neighbours (up, down, left, right) whose height is **less than or
equal** to the current cell's height. Water that reaches a cell on an ocean's border flows into that ocean.

Return every cell `[r, c]` from which rain can reach **both** oceans. The cells may be returned in any order.

## Constraints
- `1 <= m, n <= 200`
- `0 <= heights[r][c] <= 100000`

## Examples
**Example 1**
```
Input:  heights = [[1,2,2,3,5],[3,2,3,4,4],[2,4,5,3,1],[6,7,1,4,5],[5,1,1,2,4]]
Output: [[0,4],[1,3],[1,4],[2,2],[3,0],[3,1],[4,0]]
```

**Example 2**
```
Input:  heights = [[1]]
Output: [[0,0]]
```

## Signature
```java
public List<List<Integer>> pacificAtlantic(int[][] heights)
```
