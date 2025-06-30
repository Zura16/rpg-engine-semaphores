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

