import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.function.IntUnaryOperator;
import java.util.stream.IntStream;

final class Maze {
    static final int ACTIONS = 4;
    final int start;
    final int goal;
    final int[] cells;
    private final int[] offset;
    private final boolean[] open;

    Maze(int rows, int cols, long seed) {
        if (rows < 1 || cols < 1 || rows * cols < 2) {
            throw new IllegalArgumentException("Нужно хотя бы две клетки");
        }
        int width = 2 * cols + 1;
        int height = 2 * rows + 1;
        offset = new int[]{-width, width, -1, 1};
        open = new boolean[width * height];
        start = width + 1;
        goal = open.length - width - 2;
        Random random = new Random(seed);
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        stack.push(start);
        open[start] = true;
        int[] options = new int[ACTIONS];
        while (!stack.isEmpty()) {
            int here = stack.peek();
            int count = 0;
            for (int d : offset) {
                int wall = here + d;
                int x = wall % width;
                int y = wall / width;
                if (x == 0 || y == 0 || x == width - 1 || y == height - 1) continue;
                int next = wall + d;
                if (!open[next]) options[count++] = next;
            }
            if (count == 0) {
                stack.pop();
            } else {
                int next = options[random.nextInt(count)];
                open[(here + next) / 2] = true;
                open[next] = true;
                stack.push(next);
            }
        }
        cells = IntStream.range(0, open.length).filter(i -> open[i]).toArray();
    }

    int size() {
        return open.length;
    }

    int step(int state, int action) {
        int next = state + offset[action];
        return open[next] ? next : state;
    }

    int reward(int next) {
        return next == goal ? 100 : -1;
    }

    List<Integer> follow(IntUnaryOperator policy) {
        boolean[] seen = new boolean[size()];
        List<Integer> path = new ArrayList<>();
        int state = start;
        while (state != goal) {
            if (seen[state]) return List.of();
            seen[state] = true;
            path.add(state);
            state = step(state, policy.applyAsInt(state));
        }
        path.add(goal);
        return path;
    }
}
