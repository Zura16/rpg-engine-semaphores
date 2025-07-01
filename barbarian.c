#include <stdio.h>
#include <stdlib.h>
#include <signal.h>
#include <semaphore.h>
#include "dungeon_info.h"
#include "dungeon_settings.h"
#include <unistd.h>
#include <sys/mman.h>
#include <fcntl.h>

//Declaring pointers to dungeon structure and semaphore.
struct Dungeon *dungeon;
sem_t *lever;

//To handle signal for combat and semaphore operations
void Barbarian_signal_handling(int signal) {
	if (signal == DUNGEON_SIGNAL) {
		int enemyHealth = dungeon->enemy.health;
		dungeon->barbarian.attack = enemyHealth;
		printf("Barbarian attacked with strength %d!\n", dungeon->barbarian.attack);
	}
	else if (signal == SEMAPHORE_SIGNAL) {
		sem_wait(lever);
		printf("Barbarian holding lever!\n");

		int i = 0;
		while (i < 4) {
			if (dungeon->spoils[i] != '\0') {
				i++;
			} else {
				usleep(100000);
			}
		}
		sem_post(lever);
		printf("Barbarian released lever!\n");
	}

}
void signal_wrapper(int sign, siginfo_t *info, void *uncontext) {
	(void)info;
	(void)uncontext;
	Barbarian_signal_handling(sign);
}
int main() {
	int shm_fd = shm_open(dungeon_shm_name, O_RDWR, 0666);
	if (shm_fd == -1) {
		perror("shm_open failed");
		exit(1);
	}

	dungeon = mmap(NULL, sizeof(struct Dungeon), PROT_READ|PROT_WRITE, MAP_SHARED, shm_fd, 0);
	lever = sem_open(dungeon_lever_one, O_RDWR);

	struct sigaction sa = {
		.sa_sigaction = handler_wrapper,
		.sa_flags = SA_SIGINFO
	};

	sigaction(DUNGEON_SIGNAL, &sa, NULL);
	sigaction(SEMAPHORE_SIGNAL, &sa, NULL);

	while(dungeon->running) {
		pause();
	}

	munmap(dungeon, sizeof(struct Dungeon));
	close(shm_fd);
	return 0;
}
