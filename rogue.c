#include <stdio.h>
#include <sys/mman.h>
#include <fcntl.h>
#include <semaphore.h>
#include <math.h>
#include "dungeon_info.h"
#include "dungeon_settings.h"

struct Dungeon *dungeon;

void rogue_picking_lock() {
	float low = 0.0, high = MAX_PICK_ANGLE;
	while(low <= high) {
		float middle = (low + high) / 2;
		dungeon->rogue.pick = middle;
		usleep(TIME_BETWEEN_ROGUE_TICKS);

		if(fabs(dungeon->rogue.pick - dungeon->trap.value) < LOCK_THRESHOLD)
		else if(dungeon->trap.direction == 'u') low = middle + LOCK_THRESHOLD;
		else if(dungeon->trap.direction == 'd') high = middle - LOCK_THRESHOLD;
		else break;
	}
}

void treasure_collection() {
	for(int i = 0; i<4; i++) {
		while(dungeon->treasure[i] == '\0') {
			usleep(100000);
		}

		char item = dungeon->treasure[i];
		dungeon->spoils[i]=item;
		printf("rogue collected %c!\n", dungeon->spoils[i]);
	}
}

void rogue_signal_handling(int sign) {
	if(sign == DUNGEON_SIGNAL) rogue_picking_lock();
	else if(sign == SEMAPHORE_SIGNAL) treasure_collection();
}


void signal_wrapper(int sign, siginfo_t *info, void *ucontext) {
	(void)info;
	(void)ucontext;
	rogue_signal_handling(sign);
}

int main() {
	int shm_fd = shm_open(dungeon_shm_name, O_RDWR, 0666);
	dungeon = mmap(NULL, sizeof(struct Dungeon), PROT_READ| PROT_WRITE, MAP_SHARED, shm_fd, 0);

	struct sigaction sa = {
		.sa_sigaction = signal_wrapper,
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
