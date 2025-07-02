
/*I used the help of stack over flow, geeks for geeks and bro code on youtube to get through some of the mejor functions and stuff in C as I am not extremely familiar with the language and am still learning.
Questions:
1. In what order should you perform actions to  create Shared memory?
--> in order, it should be: shm_open(); ftruncate(); mmap()
shm_open(): opens or creates a shared memory object
ftuncate(): This sets the size of the shared memory object
mmap(): Using this, the shared memory object gets mapped in our process' address space.

2. What is the return type of mmap, and what can you do with it?
--> The return type of mmap is void*.
We can cast this pointer to a specific type and access fields in the shared memory.
Meaning we can even read and write data directly into tje shared memory.

3. What does fork() return, and how can that information be used?
--> There are different returns to for():
0 in the child process.
some positive integer in the parernt process.
-1 in case of an error.

We can check the the return value to confirm or distinguish between parent and child processes.

4.If exec works as intended, what happens to the process that calls it?
--> If exec works as intended, I believe that the alling process is completely replaced by the new program.

5. Do all three functions for shared memory need to be called in every single process after the first? If yes, why? If no, which ones are needed, and why would you not need to call all of them?
--> No, I don't think that we need to call all 3 functions for shared memory in every single process after the first.
Calling ftruncate again and again may overwrite or corrupt the shared memory size.

6. What does a struct look like in memory, and if I store a struct in shared memory, how do I access its various fields?
--> Struct is a contiguous block of memory where each field is stored in a defined order.
To access the fileds, just treat the pointer like any dymnamically allocated struct.

7. How do I determine the size of a struct in bytes?
--> To determine the size of struct in bytes:
Just use: sizeof(struct Dungeon)

*/
// Main game controller - manages processes and shared memory.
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
	//Cleanup previous semaphores
	sem_unlink(dungeon_lever_one);
	sem_unlink(dungeon_lever_two);

	//Create and configure shared memory
	int shm_fd = shm_open(dungeon_shm_name, O_CREAT|O_RDWR, 0660);
	ftruncate(shm_fd, sizeof(struct Dungeon));
	struct Dungeon *dungeon = mmap(NULL, sizeof(struct Dungeon),PROT_READ|PROT_WRITE, MAP_SHARED, shm_fd, 0);
	dungeon->running = true;

	//Initialize semaphores for levers
	sem_t *lever1 = sem_open(dungeon_lever_one, O_CREAT, 0660, 1);
	sem_t *lever2 = sem_open(dungeon_lever_two, O_CREAT, 0660, 1);

	//Creating character processes
	pid_t barbarian = fork();
	if(barbarian == 0) execl("./barbarian", "barbarian", NULL);

	pid_t wizard = fork();
	if(wizard == 0) execl("./wizard", "wizard", NULL);

	pid_t rogue =fork();
	if(rogue == 0) execl("./rogue", "rogue", NULL);

	//Starting dungeon simulation
	sleep(1);
	RunDungeon(wizard, rogue, barbarian);

	//Waiting for the complete treasure collection
	while(dungeon->spoils[3] == '\0') {
		usleep(100000);
	}

	//cleanup processes
	kill(barbarian, SIGTERM);
	kill(wizard, SIGTERM);
	kill(rogue, SIGTERM);

	//Waiting for the child processes to exit
	waitpid(barbarian, NULL, 0);
	waitpid(wizard, NULL, 0);
	waitpid(rogue, NULL, 0);

	//Release resources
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
