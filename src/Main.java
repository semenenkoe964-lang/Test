import java.util.Arrays;
import java.util.Locale;

public class Main {
    static final long[] SEEDS = {1, 2, 3, 4, 5, 777};
    static final double GAMMA = 0.95;
    static final int EPISODES = 2_000;
    static final int LIMIT = 300;
    static final long AGENT_SEED = 777;

    public static void main(String[] args) {
        long[] seeds = args.length == 0 ? SEEDS : Arrays.stream(args).mapToLong(Long::parseLong).toArray();
        System.out.println("| Seed | Путь BFS | Путь VI | Путь Q | Вершины BFS | Проходы VI | Обновления VI | Шаги Q | Успехи Q | Доля Q |");
        System.out.println("|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|");
        for (long seed : seeds) {
            Maze maze = new Maze(10, 10, seed);
            var bfs = Bfs.solve(maze);
            var vi = ValueIteration.solve(maze, GAMMA);
            var q = QLearning.train(maze, GAMMA, AGENT_SEED, EPISODES, LIMIT);
            System.out.printf(Locale.ROOT, "| %d | %d | %d | %d | %d | %d | %d | %d | %d/%d | %.2f%% |%n",
                    seed, bfs.path().size() - 1, vi.path().size() - 1, q.path().size() - 1,
                    bfs.visited(), vi.sweeps(), vi.updates(), q.steps(),
                    q.successes(), q.episodes(), q.successRate());
        }
    }
}
