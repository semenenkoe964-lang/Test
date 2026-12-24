import java.util.List;

public class MazeTest {
    private static void check(boolean ok, String message) {
        if (!ok) throw new AssertionError(message);
    }

    private static void checkPath(Maze maze, List<Integer> path) {
        check(!path.isEmpty(), "Нет пути");
        check(path.get(0) == maze.start, "Неверный старт");
        check(path.get(path.size() - 1) == maze.goal, "Неверный финиш");
        for (int i = 1; i < path.size(); i++) {
            int from = path.get(i - 1);
            int to = path.get(i);
            boolean valid = false;
            for (int action = 0; action < Maze.ACTIONS; action++) {
                if (maze.step(from, action) == to) valid = true;
            }
            check(from != to && valid, "Недопустимый шаг " + from + " -> " + to);
        }
    }

    public static void main(String[] args) {
        Maze corridor = new Maze(1, 3, 10);
        check(Bfs.solve(corridor).path().size() == 5, "Длина коридора");
        check(corridor.follow(s -> 0).isEmpty(), "Цикл при ударе в стену");
        var timeout = QLearning.train(corridor, Main.GAMMA, 9, 3, 1);
        check(timeout.steps() == 3 && timeout.successes() == 0, "Лимит шагов");

        for (long seed : Main.SEEDS) {
            Maze maze = new Maze(10, 10, seed);
            var bfs = Bfs.solve(maze);
            var vi = ValueIteration.solve(maze, Main.GAMMA);
            var q = QLearning.train(maze, Main.GAMMA, Main.AGENT_SEED, Main.EPISODES, Main.LIMIT);
            check(maze.cells.length == 199, "Число открытых клеток");
            checkPath(maze, bfs.path());
            checkPath(maze, vi.path());
            checkPath(maze, q.path());
            check(bfs.path().equals(vi.path()), "Путь VI, seed=" + seed);
            check(bfs.path().equals(q.path()), "Путь Q, seed=" + seed);
            check(vi.updates() == (maze.cells.length - 1L) * vi.sweeps(), "Обновления VI");
            int distance = bfs.path().size() - 1;
            long minSteps = (long) q.successes() * distance + (long) (q.episodes() - q.successes()) * Main.LIMIT;
            check(q.steps() >= minSteps && q.steps() <= (long) q.episodes() * Main.LIMIT, "Шаги Q");
        }
        System.out.println("Все проверки пройдены");
    }
}
