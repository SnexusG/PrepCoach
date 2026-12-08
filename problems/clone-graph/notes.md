# Clone Graph — notes

Topic: Graphs · Difficulty: medium · https://leetcode.com/problems/clone-graph/


## 2026-12-08
- BFS, value-indexed array of copies, two queues. O(V+E) time, O(V) extra space (O(V+E) with output). 13/13.
- Mistake: recorded a copy only when processed, so the triangle made two copies of node 3. Record it at discovery, start node before the loop.
- The test checker merges nodes by value, so it did not catch the duplicate.
- Follow-up, non-unique values: HashMap<Node,Node> keyed on reference (after a nudge).
- Follow-up, two queues: said both are needed; with the map, one queue of originals is enough (copy = map.get(original)).
