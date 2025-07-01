#include <stdio.h>
# include <stdlib.h> 
#include <unistd.h> 
#include <sys/mman.h>
#include <fcntl.h> 
#include <sys/wait.h> 
#include <semaphore.h> 
#include "dungeon_info.h"
#include "sys/types.h"

extern void RunDungeon(pid_t wizard, pid_t rogue, pid_t barbarian);

int main() {

	sem_unlink(dungeon_lever_one);
	sem_unlink(dungeon_lever_two);

	int shm_fd = shm_open(dungeon_shm_name, O_CREAT|O_RDWR, 0660);
	ftruncate(shm_fd, sizeof(struct Dungeon));
	struct Dungeon *dungeon = mmap(NULL, sizeof(struct Dungeon),PROT_READ|PROT_WRITE, MAP_SHARED, shm_fd, 0);
	dungeon->running = true;

	sem_t *lever1 = sem_open(dungeon_lever_one, O_CREAT, 0660, 1);
	sem_t *lever2 = sem_open(dungeon_lever_two, O_CREAT, 0660, 1);

	pid_t barbarian = fork();
	if(barbarian == 0) execl("./barbarian", "barbarian", NULL);

	pid_t wizard = fork();
	if(wizard == 0) execl("./wizard", "wizard", NULL);

	pid_t rogue =fork();
	if(rogue == 0) execl("./rogue", "rogue", NULL);


	sleep(1);
	RunDungeon(wizard, rogue, barbarian);

	while(dungeon->spoils[3] == '\0') {
		usleep(100000);
	}

	kill(barbarian, SIGTERM);
	kill(wizard, SIGTERM);
	kill(rogue, SIGTERM);

	waitpid(barbarian, NULL, 0):
	waitpid(wizard, NULL, 0);
	waitpid(rogue, NULL, 0);

	sem_close(lever1);
	sem_close(lever2);
	sem_unlink(dungeon_lever_one);
	sem_unlink(dungeon_lever_two);
	munmap(dungeon, sizeof(struct Dungeon));
	close(shm_fd);
	shm_unlink(dungeon_shm_name);

	printf("Dungeon cleared successfully");
	return 0;
}
