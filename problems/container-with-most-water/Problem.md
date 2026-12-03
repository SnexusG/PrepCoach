# Container With Most Water
Medium · [Original](https://leetcode.com/problems/container-with-most-water/)

You are given an integer array `height`. Element `i` is a vertical wall of height `height[i]` standing at x-position `i`.
Choose two different walls. Together with the ground they hold water; the water level cannot exceed the shorter wall,
and the width is the distance between the two positions. Walls in between do not take up space. The container cannot be tilted.

Return the largest amount of water any pair can hold.

## Constraints
- `2 <= height.length <= 100000`
- `0 <= height[i] <= 10000`

## Examples
- `height = [3,7,2,5,4]` → `12` (walls at positions 1 and 4: min(7,4) × 3 = 12)
- `height = [2,2]` → `2`
- `height = [0,5]` → `0`

## Signature
```java
public int maxArea(int[] height)
```
