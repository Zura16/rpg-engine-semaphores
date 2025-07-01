#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/mman.h>
#include <fcntl.h>
#include <sys/wait.h>
#include <semaphore.h>
#include "dungeon_info.h"

extern void RunDungeon(pid_t wizard, pid_t rogue, pid_t barbarian);

int main() {

	sem_unlink(dungeon_lever_one);
	sem_unlink(dungeon_lever_two);

	int sm_fd = sm_open(dungeon_sm_name, 0_CREAT|0_RDWR, 0660);
	ftruncate(sm_fd, sozeof(struct Dungeon);
	struct Dungeon *dungeon = mmap(NULL, sizeof(struct Dungeon),PROT_READ|PROT_WRITE, MAP_SHARED, sm_fd, 0);
	dungeon->running = true;

