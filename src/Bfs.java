import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

final class Bfs {
    record Result(List<Integer> path, int visited) {}

    static Result solve(Maze maze) {
        int[] parent = new int[maze.size()];
        Arrays.fill(parent, -1);
        parent[maze.start] = maze.start;
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        queue.add(maze.start);
        int visited = 0;
        int[] order = {1, 3, 2, 0};
        while (!queue.isEmpty()) {
            int state = queue.remove();
            visited++;
            if (state == maze.goal) break;
            for (int action : order) {
                int next = maze.step(state, action);
                if (parent[next] == -1) {
                    parent[next] = state;
                    queue.add(next);
                }
            }
        }
        if (parent[maze.goal] == -1) return new Result(List.of(), visited);
        List<Integer> path = new ArrayList<>();
        for (int state = maze.goal; state != maze.start; state = parent[state]) {
            path.add(state);
        }
        path.add(maze.start);
        Collections.reverse(path);
        return new Result(path, visited);
    }
}
