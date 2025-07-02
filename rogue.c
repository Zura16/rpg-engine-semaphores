
//Rogue: Deals with picking lock, collection of treasure and handles trap disarming
#include <stdio.h>
#include <sys/mman.h>
#include <fcntl.h>
#include <semaphore.h>
#include <math.h>
#include "dungeon_info.h"
#include "dungeon_settings.h"

//Pointer variable dungeon pointing to Dungeon struct.
struct Dungeon *dungeon;

// Binary search algorithm to pick the lock.
void rogue_picking_lock() {
	float low = 0.0, high = MAX_PICK_ANGLE;
	while(low <= high) {
		float middle = (low + high) / 2;
		dungeon->rogue.pick = middle;
		usleep(TIME_BETWEEN_ROGUE_TICKS); // Removed Direction

		//Using fabs to compare how close high and low are.
		//Adjusting search based on feedback
		if(fabs(high-low)<LOCK_THRESHOLD||dungeon->trap.direction=='-') {
			break; //if succeeds
		}
		else if(dungeon->trap.direction == 'u') low = middle + LOCK_THRESHOLD;
		else if(dungeon->trap.direction == 'd') high = middle - LOCK_THRESHOLD;

	}
}

// Treasure collection from the shared memory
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

// Signal handling for the treasure and trap things
void rogue_signal_handling(int sign) {
	if(sign == DUNGEON_SIGNAL) rogue_picking_lock();
	else if(sign == SEMAPHORE_SIGNAL) treasure_collection();
}

// POSIX signal handler wrapper
void signal_wrapper(int sign, siginfo_t *info, void *ucontext) {
	(void)info;	//Explicitly mark unused functional parameters.
	(void)ucontext; //Explicitly mark unused functional parameters.
	rogue_signal_handling(sign);
}

int main() {
	//This is to setup the shared memory
	int shm_fd = shm_open(dungeon_shm_name, O_RDWR, 0666);
	dungeon = mmap(NULL, sizeof(struct Dungeon), PROT_READ| PROT_WRITE, MAP_SHARED, shm_fd, 0);

	//To configure signal handling
	struct sigaction sa = {
		.sa_sigaction = signal_wrapper,
		.sa_flags = SA_SIGINFO
	};
	sigaction(DUNGEON_SIGNAL, &sa, NULL);
	sigaction(SEMAPHORE_SIGNAL, &sa, NULL);

	//This is the main execution loop
	while(dungeon->running) {
		pause();
	}

	//Just cleanup resources
	munmap(dungeon, sizeof(struct Dungeon));
	close(shm_fd);
	return 0;
}
