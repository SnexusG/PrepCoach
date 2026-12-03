# Number of Islands

Medium · https://leetcode.com/problems/number-of-islands/

You are given a map as an `m x n` grid of characters: `'1'` is land and `'0'` is water.
An island is a group of land cells connected horizontally or vertically (not diagonally).
Everything outside the grid is water. Return the number of islands.

## Constraints
- `1 <= m, n <= 300`
- every cell is `'0'` or `'1'`

## Examples
```
11000
11000     -> 3
00100
00011
```
```
111
010       -> 1
111
```
```
10
01        -> 2
```

## Signature
```java
public int numIslands(char[][] grid)
```
